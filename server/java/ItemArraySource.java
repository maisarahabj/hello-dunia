import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.*;
import javax.tools.*;
import com.sun.source.tree.*;
import com.sun.source.util.*;

// Parse and type-check with javac. Emit source edits, never execute learner code here.
class ItemArraySource {
 static ExpressionTree unwrap(ExpressionTree e) { while(e instanceof ParenthesizedTree p)e=p.getExpression(); return e; }
 static boolean named(ExpressionTree e,String n) { return unwrap(e) instanceof IdentifierTree i && i.getName().contentEquals(n); }
 public static void main(String[] args)throws Exception {
  String code=new String(System.in.readAllBytes(),StandardCharsets.UTF_8);
  var compiler=ToolProvider.getSystemJavaCompiler(); var diagnostics=new DiagnosticCollector<JavaFileObject>();
  var file=new SimpleJavaFileObject(URI.create("string:///Main.java"),JavaFileObject.Kind.SOURCE){public CharSequence getCharContent(boolean ignore){return code;}};
  try(var manager=compiler.getStandardFileManager(diagnostics,null,StandardCharsets.UTF_8)) {
   var task=(JavacTask)compiler.getTask(null,manager,diagnostics,List.of("-proc:none"),null,List.of(file));
   var unit=task.parse().iterator().next();task.analyze();
   if(diagnostics.getDiagnostics().stream().anyMatch(d->d.getKind()==Diagnostic.Kind.ERROR)){System.out.println("SYNTAX");return;}
   var trees=Trees.instance(task);var pos=trees.getSourcePositions();
   if(unit.getTypeDecls().size()!=1 || !(unit.getTypeDecls().get(0) instanceof ClassTree cls)){System.out.println("UNSUPPORTED");return;}
   MethodTree main=null;for(var member:cls.getMembers())if(member instanceof MethodTree m && m.getName().contentEquals("main"))main=m;
   if(main==null || main.getBody()==null){System.out.println("UNSUPPORTED");return;}
   for(Tree member:cls.getMembers())if(pos.getStartPosition(unit,member)>=0 && member!=main && !(member instanceof MethodTree m && m.getName().contentEquals("<init>") && pos.getEndPosition(unit,m)<0)){System.out.println("UNSUPPORTED");return;}
   if(unit.getPackageName()!=null||!unit.getImports().isEmpty()||main.getBody().getStatements().stream().noneMatch(t->t instanceof VariableTree v && v.getName().contentEquals("items"))){System.out.println("UNSUPPORTED");return;}
   var edits=new ArrayList<String>(); boolean[] bad={false};int[] arrays={0};
   class Scan extends TreeScanner<Void,Void> {
    int start(Tree t){return (int)pos.getStartPosition(unit,t);} int end(Tree t){return (int)pos.getEndPosition(unit,t);}
    void insert(int at,String s){edits.add(at+"\t"+Base64.getEncoder().encodeToString(s.getBytes(StandardCharsets.UTF_8)));}
    void remove(int from,int to){edits.add(from+"\tR"+(to-from));}
    void close(int at,String s){edits.add(at+"\tE:"+Base64.getEncoder().encodeToString(s.getBytes(StandardCharsets.UTF_8)));}
    String text(Tree t){return code.substring(start(t),end(t));}
    String origin(ExpressionTree e){e=unwrap(e);if(e instanceof ArrayAccessTree a && named(a.getExpression(),"items"))return "__lastRead";if(e instanceof TypeCastTree c)return origin(c.getExpression());if(e instanceof IdentifierTree i)return "__origins.getOrDefault(\""+i.getName()+"\",-1)";return "-1";}
    Set<String> allowed=Set.of("BLOCK","VARIABLE","ARRAY_TYPE","NEW_ARRAY","PRIMITIVE_TYPE","IDENTIFIER","STRING_LITERAL","INT_LITERAL","LONG_LITERAL","DOUBLE_LITERAL","FLOAT_LITERAL","BOOLEAN_LITERAL","CHAR_LITERAL","NULL_LITERAL","PARENTHESIZED","EXPRESSION_STATEMENT","ASSIGNMENT","PLUS_ASSIGNMENT","MINUS_ASSIGNMENT","PLUS","MINUS","MULTIPLY","DIVIDE","REMAINDER","UNARY_PLUS","UNARY_MINUS","POSTFIX_INCREMENT","PREFIX_INCREMENT","POSTFIX_DECREMENT","PREFIX_DECREMENT","LOGICAL_COMPLEMENT","CONDITIONAL_AND","CONDITIONAL_OR","EQUAL_TO","NOT_EQUAL_TO","LESS_THAN","LESS_THAN_EQUAL","GREATER_THAN","GREATER_THAN_EQUAL","IF","FOR_LOOP","WHILE_LOOP","DO_WHILE_LOOP","EMPTY_STATEMENT","METHOD_INVOCATION","MEMBER_SELECT","ARRAY_ACCESS","TYPE_CAST","CONDITIONAL_EXPRESSION","MODIFIERS");
    public Void scan(Tree t,Void v){if(t!=null&&!allowed.contains(t.getKind().name()))bad[0]=true;return super.scan(t,v);}
    public Void visitIdentifier(IdentifierTree t,Void v){if(t.getName().toString().startsWith("__"))bad[0]=true;return null;}
    public Void visitVariable(VariableTree t,Void v){
     String name=t.getName().toString();if(name.startsWith("__"))bad[0]=true;
     if(t.getType() instanceof ArrayTypeTree){arrays[0]++;if(!name.equals("items")||!trees.getTypeMirror(trees.getPath(unit,t)).toString().equals("java.lang.String[]")||!(t.getInitializer() instanceof NewArrayTree))bad[0]=true;else {insert(start(t.getInitializer()),"__initial(");close(end(t.getInitializer()),")"); // shorthand initializers need an explicit array expression
       if(text(t.getInitializer()).stripLeading().startsWith("{"))insert(start(t.getInitializer()),"new String[]");
     }}else if(t.getInitializer()!=null && trees.getTypeMirror(trees.getPath(unit,t)).toString().equals("java.lang.String")){insert(start(t.getInitializer()),"__value(\""+name+"\",");close(end(t.getInitializer()),","+origin(t.getInitializer())+")");}
     scan(t.getInitializer(),v);return null;
    }
    public Void visitNewArray(NewArrayTree t,Void v){if(!(t.getType()==null||Set.of("String","java.lang.String").contains(t.getType().toString())))bad[0]=true;for(var dimension:t.getDimensions())scan(dimension,v);if(t.getInitializers()!=null)for(var value:t.getInitializers())scan(value,v);return null;}
    public Void visitArrayAccess(ArrayAccessTree t,Void v){if(!named(t.getExpression(),"items")){bad[0]=true;return null;}insert(start(t),"__read(");insert(end(t.getExpression()),",");remove(end(t.getExpression()),start(t.getIndex()));remove(end(t.getIndex()),end(t));close(end(t),")");scan(t.getIndex(),v);return null;}
    public Void visitAssignment(AssignmentTree t,Void v){
     if(unwrap(t.getVariable()) instanceof ArrayAccessTree a && named(a.getExpression(),"items")){
      // Replace only structural tokens, retaining original lines for diagnostics.
      insert(start(t),"__write(");remove(end(a.getExpression()),start(a.getIndex()));insert(end(a.getExpression()),",");
      remove(end(a.getIndex()),start(t.getExpression()));insert(end(a.getIndex()),",");close(end(t),")");scan(a.getIndex(),v);scan(t.getExpression(),v);return null;
     }
     if(t.getVariable() instanceof IdentifierTree i && !i.getName().contentEquals("items") && trees.getTypeMirror(trees.getPath(unit,t.getVariable())).toString().equals("java.lang.String")) {insert(start(t.getExpression()),"__value(\""+i.getName()+"\",");close(end(t.getExpression()),","+origin(t.getExpression())+")");}
     else if(named(t.getVariable(),"items") || !(t.getVariable() instanceof IdentifierTree))bad[0]=true;
     return super.visitAssignment(t,v);
    }
    public Void visitCompoundAssignment(CompoundAssignmentTree t,Void v){if(!(t.getVariable() instanceof IdentifierTree)||named(t.getVariable(),"items")||trees.getTypeMirror(trees.getPath(unit,t.getVariable())).toString().equals("java.lang.String"))bad[0]=true;return super.visitCompoundAssignment(t,v);}
    public Void visitUnary(UnaryTree t,Void v){if(Set.of(Tree.Kind.PREFIX_INCREMENT,Tree.Kind.POSTFIX_INCREMENT,Tree.Kind.PREFIX_DECREMENT,Tree.Kind.POSTFIX_DECREMENT).contains(t.getKind())&&!(t.getExpression() instanceof IdentifierTree))bad[0]=true;return super.visitUnary(t,v);}
    public Void visitMemberSelect(MemberSelectTree t,Void v){String s=t.toString();if(!(s.equals("System.out")||s.equals("System.out.println")||s.equals("System.out.print")||(t.getIdentifier().contentEquals("length")&&named(t.getExpression(),"items"))))bad[0]=true;return super.visitMemberSelect(t,v);}
    public Void visitMethodInvocation(MethodInvocationTree t,Void v){String method=t.getMethodSelect().toString();if(!Set.of("System.out.println","System.out.print").contains(method)||t.getArguments().size()>1){bad[0]=true;return null;}if(t.getArguments().isEmpty())return super.visitMethodInvocation(t,v);var arg=t.getArguments().get(0);insert(start(arg),"__printed(");close(end(arg),","+origin(arg)+")");return super.visitMethodInvocation(t,v);}
   }
   new Scan().scan(main.getBody(),null);
   if(bad[0]||arrays[0]!=1){System.out.println("UNSUPPORTED");return;}
   System.out.println("OK");for(var edit:edits)System.out.println(edit);
  }
 }
}
