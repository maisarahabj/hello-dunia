import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.*;
import javax.tools.*;
import javax.lang.model.type.TypeKind;
import com.sun.source.tree.*;
import com.sun.source.util.*;

// Compiler AST/type analysis only. All movement results come from the Java runner.
class MovementSource {
  static final Set<String> COORDS=Set.of("avatarX","avatarY"), PARAMS=Set.of("avatarSpeed","jumpHeight"), INPUTS=Set.of("leftButton","rightButton","upButton");
  static final Set<String> KINDS=Set.of("BLOCK","VARIABLE","PRIMITIVE_TYPE","IDENTIFIER","INT_LITERAL","LONG_LITERAL","BOOLEAN_LITERAL","STRING_LITERAL","CHAR_LITERAL","NULL_LITERAL","PARENTHESIZED","TYPE_CAST","EXPRESSION_STATEMENT","ASSIGNMENT","PLUS_ASSIGNMENT","MINUS_ASSIGNMENT","MULTIPLY_ASSIGNMENT","DIVIDE_ASSIGNMENT","REMAINDER_ASSIGNMENT","PLUS","MINUS","MULTIPLY","DIVIDE","REMAINDER","UNARY_PLUS","UNARY_MINUS","LOGICAL_COMPLEMENT","CONDITIONAL_AND","CONDITIONAL_OR","EQUAL_TO","NOT_EQUAL_TO","LESS_THAN","LESS_THAN_EQUAL","GREATER_THAN","GREATER_THAN_EQUAL","IF","EMPTY_STATEMENT","METHOD_INVOCATION","MEMBER_SELECT");
  static Set<String> refs(Tree tree,Map<String,Tree> definitions,Set<String> expanding){
    Set<String> result=new HashSet<>(); if(tree==null)return result;
    new TreeScanner<Void,Void>(){public Void visitIdentifier(IdentifierTree id,Void unused){String name=id.getName().toString();result.add(name);if(definitions.containsKey(name)&&expanding.add(name)){result.addAll(refs(definitions.get(name),definitions,expanding));expanding.remove(name);}return null;}}.scan(tree,null);
    return result;
  }
  static boolean endsWithBreak(StatementTree statement){
    if(statement instanceof BreakTree)return true;
    if(statement instanceof BlockTree block&&!block.getStatements().isEmpty())return endsWithBreak(block.getStatements().get(block.getStatements().size()-1));
    return false;
  }
  public static void main(String[] args)throws Exception{
    boolean switchMode=args.length>0&&args[0].equals("switch");
    String body=new String(System.in.readAllBytes(),StandardCharsets.UTF_8);
    Set<String> inputs=switchMode?Set.of("keyPressed"):INPUTS;
    String prefix="class Main { static void main(String[] args)throws Exception { "+(switchMode?"String keyPressed=\"idle\";":"boolean leftButton=false,rightButton=false,upButton=false;")+"\n";
    String code=prefix+body+"\n} }";
    JavaCompiler compiler=ToolProvider.getSystemJavaCompiler();if(compiler==null)throw new IllegalStateException("JDK required");
    var diagnostics=new DiagnosticCollector<JavaFileObject>();
    var file=new SimpleJavaFileObject(URI.create("string:///Main.java"),JavaFileObject.Kind.SOURCE){public CharSequence getCharContent(boolean ignored){return code;}};
    try(var manager=compiler.getStandardFileManager(diagnostics,null,StandardCharsets.UTF_8)){
      var task=(JavacTask)compiler.getTask(null,manager,diagnostics,List.of("-proc:none"),null,List.of(file));
      CompilationUnitTree unit=task.parse().iterator().next();task.analyze();
      if(diagnostics.getDiagnostics().stream().anyMatch(d->d.getKind()==Diagnostic.Kind.ERROR)){System.out.println("SYNTAX");return;}
      Trees trees=Trees.instance(task);var positions=trees.getSourcePositions();BlockTree main=null;
      for(Tree root:unit.getTypeDecls())if(root instanceof ClassTree cls)for(Tree member:cls.getMembers())if(member instanceof MethodTree m&&m.getName().contentEquals("main"))main=m.getBody();
      List<StatementTree> statements=new ArrayList<>();for(var statement:main.getStatements())if(positions.getStartPosition(unit,statement)>=prefix.length())statements.add(statement);
      Map<String,VariableTree> required=new LinkedHashMap<>();Map<String,Tree> definitions=new HashMap<>();List<StatementTree> roots=new ArrayList<>();boolean[] invalid={false};int[] declarationEnd={0};
      for(var statement:statements){
        if(statement instanceof VariableTree variable){
          if(!roots.isEmpty())invalid[0]=true;
          if(trees.getTypeMirror(trees.getPath(unit,variable)).getKind()!=TypeKind.INT)invalid[0]=true;
          String name=variable.getName().toString();
          if(COORDS.contains(name)||PARAMS.contains(name))required.put(name,variable);else definitions.put(name,variable.getInitializer());
          declarationEnd[0]=Math.max(declarationEnd[0],(int)positions.getEndPosition(unit,variable)-prefix.length());
        }else if((switchMode&&statement instanceof SwitchTree)||(!switchMode&&statement instanceof IfTree))roots.add(statement);
        else if(!(statement instanceof ExpressionStatementTree e&&e.getExpression() instanceof MethodInvocationTree))invalid[0]=true;
      }
      if(required.size()!=4||roots.size()!=1||invalid[0]){System.out.println("UNSUPPORTED");return;}
      Set<IfTree> chain=Collections.newSetFromMap(new IdentityHashMap<>());IfTree branch= switchMode?null:(IfTree)roots.get(0);
      while(branch!=null){chain.add(branch);branch=branch.getElseStatement() instanceof IfTree next?next:null;}
      Set<String> names=new HashSet<>(required.keySet());names.addAll(definitions.keySet());names.addAll(inputs);names.add("System");
      var scanner=new TreeScanner<Void,Void>(){
        public Void scan(Tree tree,Void unused){if(tree!=null&&!KINDS.contains(tree.getKind().name())&&!(switchMode&&Set.of("SWITCH","CASE","BREAK","CONSTANT_CASE_LABEL","DEFAULT_CASE_LABEL").contains(tree.getKind().name())))invalid[0]=true;return super.scan(tree,unused);}
        public Void visitIdentifier(IdentifierTree tree,Void unused){if(!names.contains(tree.getName().toString())||tree.getName().toString().startsWith("__"))invalid[0]=true;return null;}
        public Void visitVariable(VariableTree tree,Void unused){if(trees.getTypeMirror(trees.getPath(unit,tree)).getKind()!=TypeKind.INT||tree.getName().toString().startsWith("__"))invalid[0]=true;scan(tree.getInitializer(),unused);return null;}
        public Void visitSwitch(SwitchTree tree,Void unused){if(!switchMode||tree!=roots.get(0))invalid[0]=true;return super.visitSwitch(tree,unused);}
        public Void visitBreak(BreakTree tree,Void unused){if(tree.getLabel()!=null)invalid[0]=true;return null;}
        public Void visitIf(IfTree tree,Void unused){if(!chain.contains(tree))invalid[0]=true;return super.visitIf(tree,unused);}
        void assignment(ExpressionTree variable){if(!(variable instanceof IdentifierTree id)||inputs.contains(id.getName().toString())||PARAMS.contains(id.getName().toString()))invalid[0]=true;}
        public Void visitAssignment(AssignmentTree tree,Void unused){assignment(tree.getVariable());return super.visitAssignment(tree,unused);}
        public Void visitCompoundAssignment(CompoundAssignmentTree tree,Void unused){assignment(tree.getVariable());return super.visitCompoundAssignment(tree,unused);}
        public Void visitMethodInvocation(MethodInvocationTree tree,Void unused){if(!Set.of("System.out.println","System.out.print").contains(tree.getMethodSelect().toString()))invalid[0]=true;return super.visitMethodInvocation(tree,unused);}
      };
      for(var statement:statements)scanner.scan(statement,null);
      // Initializers must not depend on keyboard state, or mutate another variable.
      for(var variable:required.values()){
        Set<String> used=refs(variable.getInitializer(),definitions,new HashSet<>());if(used.stream().anyMatch(inputs::contains))invalid[0]=true;
        new TreeScanner<Void,Void>(){public Void visitAssignment(AssignmentTree t,Void u){invalid[0]=true;return null;}public Void visitCompoundAssignment(CompoundAssignmentTree t,Void u){invalid[0]=true;return null;}}.scan(variable.getInitializer(),null);
      }
      if(invalid[0]){System.out.println("UNSUPPORTED");return;}
      List<String> branches=new ArrayList<>();Set<String> usedInputs=new HashSet<>();
      if(switchMode){
        SwitchTree selection=(SwitchTree)roots.get(0);ExpressionTree selector=selection.getExpression();
        while(selector instanceof ParenthesizedTree parent)selector=parent.getExpression();
        if(!(selector instanceof IdentifierTree id)||!id.getName().contentEquals("keyPressed")||selection.getCases().size()>24){System.out.println("UNSUPPORTED");return;}
        int index=0;
        for(CaseTree entry:selection.getCases()){
          if(entry.getCaseKind()!=CaseTree.CaseKind.STATEMENT||entry.getExpressions().size()>1){System.out.println("UNSUPPORTED");return;}
          String label="default";
          if(!entry.getExpressions().isEmpty()){
            if(!(entry.getExpressions().get(0) instanceof LiteralTree literal)||!(literal.getValue() instanceof String value)||!value.matches("[a-zA-Z0-9_ -]{1,64}")||value.equals("default")){System.out.println("UNSUPPORTED");return;}
            label=value;
          }
          List<? extends StatementTree> statementsInCase=entry.getStatements();
          long insertion=statementsInCase.isEmpty()?positions.getEndPosition(unit,entry):positions.getStartPosition(unit,statementsInCase.get(0));
          boolean endsBreak=!statementsInCase.isEmpty()&&endsWithBreak(statementsInCase.get(statementsInCase.size()-1));
          branches.add("CASE\t"+index+++"\t"+Base64.getEncoder().encodeToString(label.getBytes(StandardCharsets.UTF_8))+"\t"+(insertion-prefix.length())+"\t"+(endsBreak?1:0));
        }
        new TreeScanner<Void,Void>(){
          public Void visitExpressionStatement(ExpressionStatementTree statement,Void unused){
            ExpressionTree expression=statement.getExpression();
            ExpressionTree target=expression instanceof AssignmentTree assign?assign.getVariable():expression instanceof CompoundAssignmentTree assign?assign.getVariable():null;
            if(target instanceof IdentifierTree id&&COORDS.contains(id.getName().toString()))branches.add("WRITE\t"+(positions.getEndPosition(unit,statement)-prefix.length()));
            return super.visitExpressionStatement(statement,unused);
          }
        }.scan(selection,null);
      }
      branch=switchMode?null:(IfTree)roots.get(0);
      while(branch!=null){
        Set<String> conditions=refs(branch.getCondition(),definitions,new HashSet<>());conditions.retainAll(INPUTS);
        if(conditions.size()!=1||!usedInputs.add(conditions.iterator().next())){System.out.println("UNSUPPORTED");return;}
        String input=conditions.iterator().next();Set<String> xRefs=new HashSet<>(),yRefs=new HashSet<>();
        new TreeScanner<Void,Void>(){
          void collect(ExpressionTree target,ExpressionTree value,boolean compound){Set<String> used=refs(value,definitions,new HashSet<>());if(compound)used.add(target.toString());if(target.toString().equals("avatarX"))xRefs.addAll(used);if(target.toString().equals("avatarY"))yRefs.addAll(used);}
          public Void visitAssignment(AssignmentTree tree,Void unused){collect(tree.getVariable(),tree.getExpression(),false);return super.visitAssignment(tree,unused);}
          public Void visitCompoundAssignment(CompoundAssignmentTree tree,Void unused){collect(tree.getVariable(),tree.getExpression(),true);return super.visitCompoundAssignment(tree,unused);}
        }.scan(branch.getThenStatement(),null);
        branches.add("BRANCH\t"+input+"\t"+(xRefs.containsAll(Set.of("avatarX","avatarSpeed"))?1:0)+"\t"+(yRefs.containsAll(Set.of("avatarY","jumpHeight"))?1:0));
        branch=branch.getElseStatement() instanceof IfTree next?next:null;
      }
      System.out.println("OK");System.out.println("END\t"+declarationEnd[0]);
      for(var entry:required.entrySet()){Tree init=entry.getValue().getInitializer();if(init==null){System.out.println("INVALID");return;}System.out.println("DECL\t"+entry.getKey()+"\t"+(positions.getStartPosition(unit,init)-prefix.length())+"\t"+(positions.getEndPosition(unit,init)-prefix.length()));}
      branches.forEach(System.out::println);
    }
  }
}
